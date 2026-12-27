import { declareIndexPlugin } from '@remnote/plugin-sdk';
import { createLifecycle } from '../lifecycle';

const { activate, deactivate } = createLifecycle(document);
declareIndexPlugin(activate, deactivate);
