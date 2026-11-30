import { PluginRegistry } from './pluginRegistry';

export interface DispatchResult {
  handled: boolean;
  capabilityId?: string;
  pluginId?: string;
  appName?: string;
  actionId?: string;
  responseMarkdown?: string;
  isSensitive?: boolean;
  pendingExecution?: () => Promise<any>;
}

/**
 * Dynamic AI Integration Dispatcher
 * Automatically routes user natural language intents to modular capability plugins
 * registered in the PluginRegistry, with zero hardcoding in the chat logic.
 */
export async function processNaturalLanguageIntegrationCommand(
  userInput: string,
  context: { userId?: string; userConfirmed?: boolean } = {}
): Promise<DispatchResult> {
  if (!userInput || !userInput.trim()) {
    return { handled: false };
  }

  const registry = PluginRegistry.getInstance();
  const result = await registry.dispatchIntent(userInput.trim(), context);

  return result;
}
