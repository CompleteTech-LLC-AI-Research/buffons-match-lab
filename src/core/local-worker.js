import {computationChannel} from './channel.js';
/** Same numerical implementation, cooperatively chunked on the UI thread for the single-file edition. */
export class LocalCompute {
 constructor(){this.closed=false;this.receive=computationChannel(data=>{if(this.closed)return;if(data.payload && data.type==='progress'){data.payload.workers=0;data.payload.computeThread='main thread, cooperative chunks (standalone edition)';}setTimeout(()=>{if(!this.closed)this.onmessage?.({data});},0);});}
 postMessage(data){if(!this.closed)this.receive({data});}
 terminate(){this.closed=true;this.receive({data:{type:'cancel'}});}
}
