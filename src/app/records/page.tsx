"use client";

import { useState, useEffect } from 'react';
import { database } from '@/lib/firebase';
import { ref, get, update } from 'firebase/database';
import { Sidebar } from "@/components/Sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Edit, Save, X, Settings } from "lucide-react";

interface DeviceData {
  key: string;
  Name: string;
  Email: string;
  "Contact Number": string;
  Price: number;
  kwhr?: number;
  kwh?: number;
  "Serial Number"?: string;
  "Meter Number"?: string;
}

interface UsageData {
  pastUsage?: number;
  currentUsage?: number;
}

export default function RecordsPage() {
  const { toast } = useToast();
  const [devices, setDevices] = useState<DeviceData[]>([]);
  const [usageData, setUsageData] = useState<Record<string, UsageData>>({});
  const [loading, setLoading] = useState(true);
  const [editingPrice, setEditingPrice] = useState<string | null>(null);
  const [newPrice, setNewPrice] = useState<string>("");
  const [bulkPriceDialog, setBulkPriceDialog] = useState(false);
  const [bulkPrice, setBulkPrice] = useState<string>("");
  const [bulkUpdating, setBulkUpdating] = useState(false);

  useEffect(() => {
    fetchDevices();
  }, []);

  const fetchDevices = async () => {
    setLoading(true);
    try {
      const devicesRef = ref(database, 'devices');
      const snapshot = await get(devicesRef);

      if (snapshot.exists()) {
        const devicesData: DeviceData[] = [];
        const usageDataTemp: Record<string, UsageData> = {};

        snapshot.forEach((childSnapshot) => {
          const deviceId = childSnapshot.key;
          const deviceData = childSnapshot.val();

          if (deviceId && deviceData) {
            devicesData.push({
              key: deviceId,
              ...deviceData
            });
          }
        });

        // Fetch past usage for each device separately to avoid duplicate state updates
        await Promise.all(devicesData.map(async (device) => {
          try {
            const usageSnapshot = await get(ref(database, `devices/${device.key}/past usage`));
            if (usageSnapshot.exists()) {
              const pastUsage = usageSnapshot.val();
              usageDataTemp[device.key] = { pastUsage: pastUsage || 0, currentUsage: device.kwhr || device.kwh || 0 };
            } else {
              usageDataTemp[device.key] = { pastUsage: 0, currentUsage: device.kwhr || device.kwh || 0 };
            }
          } catch {
            usageDataTemp[device.key] = { pastUsage: 0, currentUsage: device.kwhr || device.kwh || 0 };
          }
        }));

        setDevices(devicesData);
        setUsageData(usageDataTemp);
      }
    } catch (error) {
      console.error('Error fetching devices:', error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to fetch device records.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handlePriceEdit = (deviceId: string, currentPrice: number) => {
    setEditingPrice(deviceId);
    setNewPrice(currentPrice.toString());
  };

  const handlePriceSave = async (deviceId: string) => {
    const price = parseFloat(newPrice);
    if (isNaN(price) || price < 0) {
      toast({
        variant: 'destructive',
        title: 'Invalid Price',
        description: 'Please enter a valid price.',
      });
      return;
    }

    try {
      await update(ref(database, `devices/${deviceId}`), { Price: price });
      setDevices(prev => prev.map(device =>
        device.key === deviceId ? { ...device, Price: price } : device
      ));
      setEditingPrice(null);
      toast({
        title: 'Success',
        description: 'Price updated successfully.',
      });
    } catch (error) {
      console.error('Error updating price:', error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to update price.',
      });
    }
  };

  const handlePriceCancel = () => {
    setEditingPrice(null);
    setNewPrice("");
  };

  const handleBulkPriceUpdate = async () => {
    const price = parseFloat(bulkPrice);
    if (isNaN(price) || price < 0) {
      toast({
        variant: 'destructive',
        title: 'Invalid Price',
        description: 'Please enter a valid price.',
      });
      return;
    }

    setBulkUpdating(true);
    try {
      const updatePromises = devices.map(device =>
        update(ref(database, `devices/${device.key}`), { Price: price })
      );

      await Promise.all(updatePromises);

      // Update local state
      setDevices(prev => prev.map(device => ({ ...device, Price: price })));

      setBulkPriceDialog(false);
      setBulkPrice("");
      toast({
        title: 'Success',
        description: `Price updated for all ${devices.length} devices.`,
      });
    } catch (error) {
      console.error('Error updating bulk prices:', error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to update prices for all devices.',
      });
    } finally {
      setBulkUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen bg-gray-900">
        <Sidebar />
        <div className="flex-1 flex flex-col">
          <main className="flex-1 p-6">
            <div className="max-w-7xl mx-auto">
              <h1 className="text-3xl font-bold text-white mb-6">Records</h1>
              <div className="bg-gray-800 rounded-lg shadow-sm p-6">
                <Skeleton className="h-8 w-full mb-4" />
                <Skeleton className="h-8 w-full mb-4" />
                <Skeleton className="h-8 w-full mb-4" />
                <Skeleton className="h-8 w-full" />
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-900">
      <Sidebar />
      <div className="flex-1 flex flex-col">
        <main className="flex-1 p-6">
          <div className="max-w-7xl mx-auto">
            <div className="mb-6">
              <h1 className="text-3xl font-bold text-white mb-2">Records</h1>
              <div className="text-lg text-gray-300 font-medium">
                {new Date().toLocaleDateString('en-US', {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
              </div>
            </div>
            <div className="rounded-lg overflow-hidden bg-white">
              <div className="p-6">
                <div className="flex justify-between items-center">
                  <div>
                    <h2 className="text-xl font-semibold text-gray-900">Device Records</h2>
                    <p className="text-gray-700 mt-1">View and manage all device records, usage data, and pricing.</p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      onClick={() => {
                        // Export CSV logic
                        const headers = ["Meter Number", "Name", "Serial Number", "Past Usage (kWh)", "Current Usage (kWh)", "Price (₱/kWh)"];
                        const rows = devices.map(device => [
                          device["Meter Number"] || device.key || "",
                          device.Name || "",
                          device["Serial Number"] || "",
                          (usageData[device.key]?.pastUsage ?? 0).toFixed(2),
                          (usageData[device.key]?.currentUsage ?? 0).toFixed(2),
                          device.Price?.toFixed(2) || "0.00"
                        ]);

                        const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
                        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
                        const url = URL.createObjectURL(blob);
                        const link = document.createElement("a");
                        link.setAttribute("href", url);
                        link.setAttribute("download", `device_records_${new Date().toISOString().slice(0,7)}.csv`);
                        link.style.visibility = "hidden";
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                      }}
                      className="bg-blue-600 hover:bg-blue-700 text-white"
                    >
                      Export Data
                    </Button>
                    <Dialog open={bulkPriceDialog} onOpenChange={setBulkPriceDialog}>
                      <DialogTrigger asChild>
                        <Button className="bg-sems-primary hover:bg-sems-primary/90 text-white">
                          <Settings className="h-4 w-4 mr-2" />
                          Adjust All Prices
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Bulk Price Adjustment</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4">
                          <div>
                            <Label htmlFor="bulk-price">New Price (₱/kWh)</Label>
                            <Input
                              id="bulk-price"
                              type="number"
                              step="0.01"
                              value={bulkPrice}
                              onChange={(e) => setBulkPrice(e.target.value)}
                              placeholder="Enter new price for all devices"
                              className="mt-1"
                            />
                          </div>
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="outline"
                              onClick={() => {
                                setBulkPriceDialog(false);
                                setBulkPrice("");
                              }}
                            >
                              Cancel
                            </Button>
                            <Button
                              onClick={handleBulkPriceUpdate}
                              disabled={bulkUpdating}
                              className="bg-sems-primary hover:bg-sems-primary/90"
                            >
                              {bulkUpdating ? (
                                <>Updating...</>
                              ) : (
                                <>
                                  <Save className="h-4 w-4 mr-2" />
                                  Update All
                                </>
                              )}
                            </Button>
                          </div>
                        </div>
                      </DialogContent>
                    </Dialog>
                  </div>
                </div>
              </div>
              <div className="overflow-x-auto rounded-b-lg">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Meter Number</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Serial Number</TableHead>
                    {/* <TableHead>Contact</TableHead> */}
                      <TableHead>Past Usage (kWh)</TableHead>
                      <TableHead>Current Usage (kWh)</TableHead>
                      <TableHead>Price (₱/kWh)</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {devices.map((device) => {
                      const usage = usageData[device.key] || { pastUsage: 0, currentUsage: 0 };
                      return (
                        <TableRow key={device.key}>
                          <TableCell>{device["Meter Number"] || device.key}</TableCell>
                          <TableCell className="font-medium">{device.Name}</TableCell>
                          <TableCell>{device["Serial Number"] || "N/A"}</TableCell>
                          {/* <TableCell>{device["Contact Number"]}</TableCell> */}
                          <TableCell>{usage.pastUsage?.toFixed(2) || "0.00"}</TableCell>
                          <TableCell>{usage.currentUsage?.toFixed(2) || "0.00"}</TableCell>
                          <TableCell>
                            {editingPrice === device.key ? (
                              <div className="flex items-center gap-2">
                                <Input
                                  type="number"
                                  step="0.01"
                                  value={newPrice}
                                  onChange={(e) => setNewPrice(e.target.value)}
                                  className="w-20 text-gray-900 bg-sems-background border-sems-primary focus:border-sems-primary focus:ring-2 focus:ring-sems-primary/20"
                                />
                                <Button
                                  size="sm"
                                  onClick={() => handlePriceSave(device.key)}
                                  className="h-8 w-8 p-0"
                                >
                                  <Save className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={handlePriceCancel}
                                  className="h-8 w-8 p-0"
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              </div>
                            ) : (
                              <span>₱{device.Price?.toFixed(2) || "0.00"}</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handlePriceEdit(device.key, device.Price || 0)}
                              disabled={editingPrice === device.key}
                              className="bg-gray-200 hover:bg-gray-300 text-black border-gray-400"
                            >
                              <Edit className="h-4 w-4 mr-1" />
                              Adjust Price
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              {devices.length === 0 && (
                <div className="p-6 text-center text-gray-500">
                  No device records found.
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
