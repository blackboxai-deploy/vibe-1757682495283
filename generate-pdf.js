const puppeteer = require('puppeteer');
const path = require('path');

(async () => {
  const browser = await puppeteer.launch({
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const page = await browser.newPage();

  // Load the HTML file
  const htmlPath = path.join(__dirname, 'findings.html');
  await page.goto(`file://${htmlPath}`, { waitUntil: 'networkidle0' });

  // Generate PDF
  await page.pdf({
    path: 'findings.pdf',
    format: 'A4',
    printBackground: true,
    margin: {
      top: '20px',
      right: '20px',
      bottom: '20px',
      left: '20px'
    }
  });

  await browser.close();
  console.log('PDF generated successfully: findings.pdf');
})();
