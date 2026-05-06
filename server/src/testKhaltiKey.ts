import axios from 'axios';
import dotenv from 'dotenv';
import path from 'path';

// Load the server .env variables
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const testKhaltiKey = async () => {
  const secretKey = process.env.KHALTI_SECRET_KEY;
  
  if (!secretKey) {
    console.error('❌ Error: KHALTI_SECRET_KEY is not defined in server/.env');
    return;
  }

  console.log(`🔍 Testing Khalti Key: ${secretKey.substring(0, 5)}...${secretKey.substring(secretKey.length - 4)}`);

  // Key format info:
  // Sandbox keys (test-admin.khalti.com) = 32-char hex string — VALID format
  // Production keys (admin.khalti.com)   = 'live_secret_key_XXXXX' format
  if (secretKey.length === 32) {
    console.log('✅ Key format: 32-char hex (valid sandbox format)');
  } else if (secretKey.startsWith('live_secret_key_')) {
    console.log('✅ Key format: live_secret_key (valid production format)');
  } else {
    console.log('⚠️  Key format: unrecognized — expected 32-char hex (sandbox) or live_secret_key_XXX (production)');
  }

  // Determine correct endpoint
  // ✅ Sandbox:    https://dev.khalti.com/api/v2  (NOT a.khalti.com — that domain is deprecated)
  // ✅ Production: https://khalti.com/api/v2
  const isTestKey = secretKey.includes('test_secret_key_') || process.env.NODE_ENV === 'development';
  const baseUrl = isTestKey ? 'https://dev.khalti.com/api/v2' : 'https://khalti.com/api/v2';
  
  console.log(`🌐 Using Endpoint: ${baseUrl}/epayment/initiate/`);

  try {
    await axios.post(
      `${baseUrl}/epayment/initiate/`,
      {
        return_url: "http://localhost:3000/billing",
        website_url: "http://localhost:3000",
        amount: 1000,
        purchase_order_id: "test1234",
        purchase_order_name: "Test Check"
      },
      {
        headers: {
          'Authorization': `Key ${secretKey}`,
          'Content-Type': 'application/json'
        }
      }
    );
    
    console.log('✅ SUCCESS: Key is valid and authorized!');
  } catch (error: any) {
    if (error.response?.status === 400) {
      console.log('✅ SUCCESS: Key is valid! (Khalti returned 400 Bad Request for the payload, but Authorization succeeded).');
    } else if (error.response?.status === 401) {
      console.error('❌ FAILED: 401 Unauthorized. Your token is invalid for this environment.');
      console.error('   Details:', error.response.data);
    } else {
      console.error(`❓ UNKNOWN ERROR (${error.response?.status}):`, error.response?.data || error.message);
    }
  }
};

testKhaltiKey();
