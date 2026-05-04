import { VendorService } from '../src/modules/vendor/vendor.service';

const service = new VendorService();

async function testLogin() {
  const email = 'hariforworks2@gmail.com';
  const password = 'H@ri2005';
  
  console.log(`Attempting login for: ${email}`);
  
  try {
    const result = await service.login(email, password);
    console.log('Login successful!');
    console.log(result.user);
  } catch (error: any) {
    console.error('Login failed:');
    console.error(`Status: ${error.status}`);
    console.error(`Message: ${error.message}`);
  }
}

testLogin();
