import axios from 'axios';

async function test() {
  try {
    const res = await axios.post('http://localhost:5000/api/super-admin/login', {
      email: 'superadmin@learn2drive.com',
      password: 'admin123'
    });
    console.log('Login Result:', res.data);
  } catch (err: any) {
    console.log('Login Error:', err.response?.data || err.message);
  }
}

test();
