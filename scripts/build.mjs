import {cpSync,rmSync,readdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
for(const dir of ['public','src']){
  for(const file of readdirSync(dir))if(file.endsWith('.mjs'))execFileSync(process.execPath,['--check',dir+'/'+file])
}
rmSync('dist',{recursive:true,force:true})
cpSync('public','dist',{recursive:true})
console.log('Built client · npm start serves dist and the local Tevm API')
