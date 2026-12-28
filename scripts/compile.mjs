import solc from 'solc'
import {readFileSync,writeFileSync} from 'node:fs'
const file='LastMile.sol'
const result=JSON.parse(solc.compile(JSON.stringify({
  language:'Solidity',sources:{[file]:{content:readFileSync('contract/'+file,'utf8')}},
  settings:{optimizer:{enabled:true,runs:200},evmVersion:'shanghai',outputSelection:{'*':{'*':['abi','evm.deployedBytecode.object']}}}
})))
if(result.errors?.length) throw Error(result.errors.map(e=>e.formattedMessage).join('\n'))
const {abi,evm}=result.contracts[file].LastMile
const compiled=JSON.stringify({compiler:solc.version(),abi,code:'0x'+evm.deployedBytecode.object})+'\n'
const path='contract/runtime.json'
if(process.argv.includes('--check')){
  if(compiled!==readFileSync(path,'utf8')) throw Error('Run npm run compile to rebuild runtime')
}else writeFileSync(path,compiled)
console.log(solc.version(),evm.deployedBytecode.object.length/2,'bytes')
