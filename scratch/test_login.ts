import { VendorService } from '../src/modules/vendor/vendor.service';

async function testLogin() {
  const service = new VendorService();
  try {
    const result = await service.login('hariforworks1@gmail.com', 'H@ri2005');
    console.log('✅ Login successful:', JSON.stringify(result, null, 2));
  } catch (error: any) {
    console.error('❌ Login failed:', error.message, 'Status:', error.status);
  }
  process.exit(0);
}

testLogin();
