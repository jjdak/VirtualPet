import {generate} from '../core/world.mjs'
self.onmessage=({data:{seed,epoch}})=>self.postMessage({map:generate(seed),epoch})
