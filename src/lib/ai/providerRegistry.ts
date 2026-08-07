import type { AIProvider, AIProviderType } from "@/lib/types";
import { MockProvider } from "./MockProvider";

const registry = new Map<AIProviderType, () => AIProvider>();

registry.set("mock", () => new MockProvider());

export function registerProvider(type: AIProviderType, factory: () => AIProvider): void {
  registry.set(type, factory);
}

export function getProvider(type: AIProviderType, apiKey?: string): AIProvider {
  const factory = registry.get(type);
  if (factory) {
    const provider = factory();
    if (apiKey && provider.type !== "mock") {
      Object.defineProperty(provider, "_apiKey", { value: apiKey, writable: false });
    }
    return provider;
  }
  return new MockProvider();
}

export function getAvailableProviders(): AIProviderType[] {
  return Array.from(registry.keys());
}
