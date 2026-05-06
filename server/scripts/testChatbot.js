// Simple test script to POST to /api/chatbot/ask
// This script will register a temporary user, then call the chatbot endpoint with the returned access token.
// NOTE: Running repeatedly will create new users unless the email is reused; use a unique email for idempotence.
(async () => {
  try {
    const regRes = await fetch('http://localhost:5000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test User', email: 'test+chatbot@example.com', password: 'Password123!' }),
    });
    const regJson = await regRes.json().catch(() => ({}));
    if (!regRes.ok) {
      console.log('Register failed or user exists:', regRes.status, regJson);
    }

    // Try login to get access token
    const loginRes = await fetch('http://localhost:5000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test+chatbot@example.com', password: 'Password123!' }),
    });
    const loginJson = await loginRes.json();
    if (!loginRes.ok) {
      console.error('Login failed:', loginRes.status, loginJson);
      process.exit(1);
    }
    const token = loginJson.token;
    console.log('Obtained token:', !!token);

    // Use a prompt that will not match the server's dynamic handlers
    const aiPrompt = 'Please write a short, factual summary of inventory management best practices.';
      const res = await fetch('http://localhost:5000/api/chatbot/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        // Use a non-inventory prompt to ensure we hit the AI proxy instead of built-in rules
        body: JSON.stringify({ message: 'Write a short haiku about inventory management.', mode: 'ai' }),
      });
    const text = await res.text();
    console.log('CHAT STATUS', res.status);
    console.log('CHAT BODY', text);
  } catch (err) {
    console.error('Request failed:', err);
    process.exitCode = 1;
  }
})();
