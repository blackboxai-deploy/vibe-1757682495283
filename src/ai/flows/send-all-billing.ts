'use server';
/**
 * @fileOverview A flow for sending billing notifications to all users.
 *
 * - sendAllBilling - A function that sends billing notifications to all users via Gmail.
 * - SendAllBillingOutput - The return type for the sendAllBilling function.
 */

import { z } from 'zod';
import { database } from '@/lib/firebase';
import { ref, get } from 'firebase/database';
import { generateBillingNotification } from './generate-billing-notification';
import { sendNotification } from './send-notification';

const SendAllBillingOutputSchema = z.object({
  success: z.boolean().describe('Whether all billing notifications were sent successfully.'),
  message: z.string().describe('A message indicating the result of the operation.'),
  successCount: z.number().describe('Number of notifications sent successfully.'),
  failureCount: z.number().describe('Number of notifications that failed to send.'),
});
export type SendAllBillingOutput = z.infer<typeof SendAllBillingOutputSchema>;

interface FirebaseDevice {
  key: string;
  Name: string;
  Email: string;
  "Contact Number": string;
  Price: number;
  kwhr?: number;
  kwh?: number;
}

export async function sendAllBilling(): Promise<SendAllBillingOutput> {
  'use server';
  
  console.log('sendAllBilling function called');
  
  try {
    // Fetch all devices from Firebase
    const devicesRef = ref(database, 'devices');
    const snapshot = await get(devicesRef);
    
    if (!snapshot.exists()) {
      return {
        success: false,
        message: 'No devices found in the database.',
        successCount: 0,
        failureCount: 0,
      };
    }

    const data = snapshot.val();
    const devices: FirebaseDevice[] = Object.keys(data).map((key) => ({
      key: key,
      ...data[key],
    }));

    // Filter devices that have valid email addresses
    const devicesWithEmail = devices.filter(device => 
      device.Email && 
      device.Email.trim() !== '' && 
      device.Email.includes('@')
    );

    if (devicesWithEmail.length === 0) {
      return {
        success: false,
        message: 'No devices found with valid email addresses.',
        successCount: 0,
        failureCount: 0,
      };
    }

    let successCount = 0;
    let failureCount = 0;
    const errors: string[] = [];

    // Process each device
    for (const device of devicesWithEmail) {
      try {
        // Calculate billing details
        const dueDate = new Date();
        dueDate.setDate(dueDate.getDate() + 30);
        const power = device.kwhr ?? device.kwh ?? 0;
        const amountDue = (power * (device.Price || 0)).toFixed(2);

        // Generate billing notification
        const billingNotification = await generateBillingNotification({
          customerName: device.Name || 'Customer',
          amountDue: amountDue,
          dueDate: dueDate.toLocaleDateString(),
          meterId: device.key,
          usage: `${power.toFixed(2)} kWh`,
          statementLink: `https://example.com/billing/${device.key}`,
          notificationMethod: 'GMail',
        });

        // Send notification
        const result = await sendNotification({
          recipient: device.Email,
          subject: billingNotification.subject,
          body: billingNotification.body,
          method: 'GMail',
        });

        if (result.success) {
          successCount++;
          console.log(`Successfully sent billing to ${device.Email}`);
        } else {
          failureCount++;
          errors.push(`Failed to send to ${device.Email}: ${result.message}`);
          console.error(`Failed to send to ${device.Email}:`, result.message);
        }
      } catch (error: any) {
        failureCount++;
        errors.push(`Error processing ${device.Email}: ${error.message}`);
        console.error(`Error processing device ${device.key}:`, error);
      }
    }

    const totalProcessed = successCount + failureCount;
    const isSuccess = successCount > 0;
    
    let message = `Processed ${totalProcessed} devices. `;
    message += `Successfully sent ${successCount} billing notifications. `;
    if (failureCount > 0) {
      message += `${failureCount} failed to send.`;
    }

    return {
      success: isSuccess,
      message: message,
      successCount: successCount,
      failureCount: failureCount,
    };

  } catch (error: any) {
    console.error('Error in sendAllBilling:', error);
    return {
      success: false,
      message: `Failed to send billing notifications: ${error.message}`,
      successCount: 0,
      failureCount: 0,
    };
  }
}
