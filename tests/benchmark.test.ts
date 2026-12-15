import {it,expect} from 'vitest'
import {stats} from '../scripts/stats'
it('uses the median and nearest-rank p95 of successful requests',()=>{
expect(stats([null,...Array.from({length:50},(_,i)=>50-i)])).toEqual({successful:50,failed:1,median_ms:25.5,p95_ms:48})
expect(stats([null])).toEqual({successful:0,failed:1,median_ms:null,p95_ms:null})
})
