import { AIProvider, AIProviderConfig } from '@/types/api';
import { callOllama, analyzeWithImageOllama, followUpAnalysisOllama, isOllamaAvailable } from './ollama';
import { callGemini, analyzeWithImageGemini, followUpAnalysisGemini, isGeminiAvailable } from './gemini';

export function getAvailableProviders(): AIProviderConfig[] {
  const providers: AIProviderConfig[] = [];

  if (isOllamaAvailable()) {
    providers.push({ name: 'ollama', available: true });
  } else {
    providers.push({ name: 'ollama', available: false, error: 'OLLAMA_API_KEY not configured' });
  }

  if (isGeminiAvailable()) {
    providers.push({ name: 'gemini', available: true });
  } else {
    providers.push({ name: 'gemini', available: false, error: 'GEMINI_API_KEY not configured' });
  }

  return providers;
}

export function getProviderPriority(): AIProvider[] {
  const priority = process.env.AI_PROVIDER_PRIORITY || 'gemini,ollama';
  return priority.split(',').map(p => p.trim() as AIProvider);
}

export function selectProvider(preferredProvider?: AIProvider): AIProvider {
  const providers = getAvailableProviders();
  const priority = getProviderPriority();

  if (preferredProvider) {
    const provider = providers.find(p => p.name === preferredProvider && p.available);
    if (provider) {
      return preferredProvider;
    }
  }

  for (const providerName of priority) {
    const provider = providers.find(p => p.name === providerName && p.available);
    if (provider) {
      return providerName as AIProvider;
    }
  }

  throw new Error('No AI providers are available. Please configure OLLAMA_API_KEY or GEMINI_API_KEY with valid API keys (not placeholder values).');
}

export async function analyzeWithImage(
  prompt: string,
  imageBase64: string,
  modelSize: number = 90,
  preferredProvider?: AIProvider
): Promise<{ result: string; provider: AIProvider }> {
  const provider = selectProvider(preferredProvider);

  try {
    let result: string;
    
    if (provider === 'gemini') {
      result = await analyzeWithImageGemini(prompt, imageBase64);
    } else {
      result = await analyzeWithImageOllama(prompt, imageBase64, modelSize);
    }

    return { result, provider };
  } catch (error) {
    console.error(`${provider} analysis failed:`, error);
    
    const fallbackProviders = getProviderPriority().filter(p => p !== provider);
    for (const fallbackProvider of fallbackProviders) {
      const providers = getAvailableProviders();
      const providerConfig = providers.find(p => p.name === fallbackProvider && p.available);
      
      if (providerConfig) {
        try {
          console.log(`Falling back to ${fallbackProvider}`);
          let result: string;
          
          if (fallbackProvider === 'gemini') {
            result = await analyzeWithImageGemini(prompt, imageBase64);
          } else {
            result = await analyzeWithImageOllama(prompt, imageBase64, modelSize);
          }

          return { result, provider: fallbackProvider };
        } catch (fallbackError) {
          console.error(`${fallbackProvider} fallback failed:`, fallbackError);
          continue;
        }
      }
    }

    throw error;
  }
}

export async function followUpAnalysis(
  initialPrompt: string,
  imageBase64: string,
  initialResult: string,
  followUpPrompt: string,
  modelSize: number = 90,
  preferredProvider?: AIProvider
): Promise<{ result: string; provider: AIProvider }> {
  const provider = selectProvider(preferredProvider);

  try {
    let result: string;
    
    if (provider === 'gemini') {
      result = await followUpAnalysisGemini(initialPrompt, imageBase64, initialResult, followUpPrompt);
    } else {
      result = await followUpAnalysisOllama(initialPrompt, imageBase64, initialResult, followUpPrompt, modelSize);
    }

    return { result, provider };
  } catch (error) {
    console.error(`${provider} follow-up analysis failed:`, error);
    
    const fallbackProviders = getProviderPriority().filter(p => p !== provider);
    for (const fallbackProvider of fallbackProviders) {
      const providers = getAvailableProviders();
      const providerConfig = providers.find(p => p.name === fallbackProvider && p.available);
      
      if (providerConfig) {
        try {
          console.log(`Falling back to ${fallbackProvider} for follow-up`);
          let result: string;
          
          if (fallbackProvider === 'gemini') {
            result = await followUpAnalysisGemini(initialPrompt, imageBase64, initialResult, followUpPrompt);
          } else {
            result = await followUpAnalysisOllama(initialPrompt, imageBase64, initialResult, followUpPrompt, modelSize);
          }

          return { result, provider: fallbackProvider };
        } catch (fallbackError) {
          console.error(`${fallbackProvider} follow-up fallback failed:`, fallbackError);
          continue;
        }
      }
    }

    throw error;
  }
}

export async function callAI(
  prompt: string,
  preferredProvider?: AIProvider
): Promise<{ result: string; provider: AIProvider }> {
  const provider = selectProvider(preferredProvider);

  try {
    let result: string;
    
    if (provider === 'gemini') {
      result = await callGemini(prompt);
    } else {
      const messages = [{ role: 'user' as const, content: prompt }];
      result = await callOllama(messages);
    }

    return { result, provider };
  } catch (error) {
    console.error(`${provider} call failed:`, error);
    
    const fallbackProviders = getProviderPriority().filter(p => p !== provider);
    for (const fallbackProvider of fallbackProviders) {
      const providers = getAvailableProviders();
      const providerConfig = providers.find(p => p.name === fallbackProvider && p.available);
      
      if (providerConfig) {
        try {
          console.log(`Falling back to ${fallbackProvider}`);
          let result: string;
          
          if (fallbackProvider === 'gemini') {
            result = await callGemini(prompt);
          } else {
            const messages = [{ role: 'user' as const, content: prompt }];
            result = await callOllama(messages);
          }

          return { result, provider: fallbackProvider };
        } catch (fallbackError) {
          console.error(`${fallbackProvider} fallback failed:`, fallbackError);
          continue;
        }
      }
    }

    throw error;
  }
}