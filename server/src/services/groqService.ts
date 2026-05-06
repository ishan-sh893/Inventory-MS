import Groq from 'groq-sdk';

/**
 * Call Groq API using the official SDK.
 *
 * Required environment variables:
 * - GROQ_API_KEY (API key from https://console.groq.com)
 * - GROQ_MODEL (optional, defaults to llama-3.1-70b-versatile)
 */
export async function queryGroq(prompt: string): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY;
  const model = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
  const timeoutMs = Number(process.env.GROQ_TIMEOUT_MS || 25000);

  console.log('--- QUERY GROQ RUNTIME ---');
  console.log('Model:', model);
  console.log('Prompt preview:', prompt.substring(0, 100));

  if (!apiKey) {
    throw new Error('GROQ_API_KEY must be set in environment variables');
  }

  const groq = new Groq({
    apiKey,
    timeout: timeoutMs,
  });

  try {
    console.log('Making Groq API request...');
    const completion = await groq.chat.completions.create({
      model,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.7,
      max_tokens: 1024,
    });

    const reply = completion.choices[0]?.message?.content;

    if (!reply) {
      throw new Error('No content in Groq response');
    }

    console.log('Groq API response received, length:', reply.length);
    if (process.env.GROQ_DEBUG === '1') {
      console.log('GROQ DEBUG - Full response:', reply);
    }

    return reply;
  } catch (error) {
    console.error('Groq API Error:', error instanceof Error ? error.message : error);
    if (process.env.GROQ_DEBUG === '1') {
      console.error('GROQ DEBUG - Full error:', error);
    }
    throw error;
  }
}

/**
 * Call Groq API with separate system and user messages.
 * Used for business analysis where a data-rich system prompt
 * provides context and the user message is the actual question.
 */
export async function queryGroqWithSystem(
  systemPrompt: string,
  userPrompt: string,
): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY;
  const model = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
  const timeoutMs = Number(process.env.GROQ_TIMEOUT_MS || 25000);

  console.log('--- QUERY GROQ (SYSTEM+USER) ---');
  console.log('Model:', model);
  console.log('System prompt length:', systemPrompt.length);
  console.log('User prompt:', userPrompt.substring(0, 100));

  if (!apiKey) {
    throw new Error('GROQ_API_KEY must be set in environment variables');
  }

  const groq = new Groq({
    apiKey,
    timeout: timeoutMs,
  });

  try {
    console.log('Making Groq API request with system context...');
    const completion = await groq.chat.completions.create({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.7,
      max_tokens: 1024,
    });

    const reply = completion.choices[0]?.message?.content;

    if (!reply) {
      throw new Error('No content in Groq response');
    }

    console.log('Groq API response received, length:', reply.length);
    return reply;
  } catch (error) {
    console.error('Groq API Error:', error instanceof Error ? error.message : error);
    throw error;
  }
}

export default {
  queryGroq,
  queryGroqWithSystem,
};
