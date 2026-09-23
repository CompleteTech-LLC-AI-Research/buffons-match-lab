import {computationChannel} from './channel.js';
self.onmessage=computationChannel(data=>postMessage(data));
