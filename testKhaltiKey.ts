import axios from 'axios';
import dotenv from 'dotenv';
import path from 'path';

// Load the server .env variables
dotenv.config({ path: path.resolve(__dirname, './server/.env') });

const testKhaltiKey = async () => {
  const secretKey = process.env.KHALTI_SECRET_KEY;
  
  if (!secretKey) {
    console.error('❌ Error: KHALTI_SECRET_KEY is not defined in server/.env');
    return;
  }

  console.log(`🔍 Testing Khalti Key: ${secretKey.substring(0, 5)}...${secretKey.substring(secretKey.length - 4)}`);

  // Key validation check
  if (!secretKey.includes('secret_key_') && secretKey.length === 32) {
    console.log('⚠️  WARNING: This looks like a legacy V1 key (32-character hex).');
    console.log('   Khalti KPG-2 requires keys starting with "live_secret_key_" or "test_secret_key_".');
    console.log('   If this test fails with 401 Unauthorized, you MUST generate a new key from the V2 Dashboard.');
  }

  // Determine correct endpoint
  const isTestKey = secretKey.includes('test_secret_key_');
  const baseUrl = isTestKey ? 'https://a.khalti.com/api/v2' : 'https://khalti.com/api/v2';
  
  console.log(`🌐 Using Endpoint: ${baseUrl}/epayment/initiate/`);

  try {
    // We send a minimal dummy payload to test if the authorization header is accepted
    // We expect a 400 Bad Request (missing fields) if the key is VALID
    // We expect a 401 Unauthorized if the key is INVALID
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
