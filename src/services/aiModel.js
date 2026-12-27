// The only file that talks to the AI provider. DeepSeek uses the OpenAI chat format, so another provider
// with the same format works by changing AI_BASE_URL and AI_MODEL.
const DEFAULT_BASE_URL = 'https://api.deepseek.com';
const DEFAULT_MODEL = 'deepseek-flash';
const MAX_TOKENS = 16000;

class AiModelError extends Error {}

function apiKey() {
  return (process.env.AI_API_KEY || '').trim();
}

function isConfigured() {
  return Boolean(apiKey());
}

// Sends the conversation and returns the reply as text, which is meant to be JSON.
async function askModel(messages, signal) {
  let response;
  let data;
  try {
    response = await fetch((process.env.AI_BASE_URL || DEFAULT_BASE_URL) + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey() },
      body: JSON.stringify({
        model: process.env.AI_MODEL || DEFAULT_MODEL,
        messages,
        response_format: { type: 'json_object' },
        reasoning_effort: 'low',
        max_tokens: MAX_TOKENS
      }),
      signal
    });
    data = await response.json();
  } catch (error) {
    throw new AiModelError('No usable answer from the AI provider: ' + error.name);
  }

  if (!response.ok) {
    throw new AiModelError('The AI provider returned status ' + response.status);
  }
  const choice = data.choices?.[0];
  if (choice?.finish_reason !== 'stop') {
    throw new AiModelError('The AI stopped early: ' + choice?.finish_reason);
  }
  return choice.message?.content || '';
}

module.exports = { askModel, isConfigured, AiModelError };
