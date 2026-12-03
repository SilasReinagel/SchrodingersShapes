import { getCampaignDefinition } from './campaignGeneration';

self.onmessage = (event: MessageEvent<number>) => {
  self.postMessage(getCampaignDefinition(event.data));
};
