'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {root,local}=require('./site-files.cjs');
const voids=new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);
const rawText=new Set(['script','style','textarea','title']);
const blocks=new Set(['address','article','aside','blockquote','div','dl','fieldset','figcaption','figure','footer','form','h1','h2','h3','h4','h5','h6','header','hr','main','nav','ol','p','pre','section','table','ul']);
const phrasing=new Set(['p','span','strong','b','em','i','u','small','label','button','h1','h2','h3','h4','h5','h6']);
const children={ul:new Set(['li','script','template']),ol:new Set(['li','script','template']),tr:new Set(['td','th','script','template']),thead:new Set(['tr','script','template']),tbody:new Set(['tr','script','template']),tfoot:new Set(['tr','script','template']),colgroup:new Set(['col','template']),select:new Set(['option','optgroup','hr','script','template']),optgroup:new Set(['option','script','template'])};
function attributes(tag){
 const start=tag.match(/^<\/?[\w:-]+/)[0].length;
 return [...tag.slice(start).replace(/\/?\s*>$/,'').matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)].map(m=>({name:m[1].toLowerCase(),value:m[2]??m[3]??m[4]??''}));
}
function inspectStructure(html,{fragment=false,expanded=false}={}){
 const issues=[];const stack=[];const ids=new Map();const refs=[];const counts=new Map();
 const tokens=/<!--[\s\S]*?-->|<!doctype[^>]*>|<\/?([a-z][\w:-]*)\b(?:[^<>"']|"[^"]*"|'[^']*')*>/gi;
 let previous=0;let line=1;
 const issue=(message,at=line)=>issues.push({line:at,message});
 for(let match;(match=tokens.exec(html));){
  line+=(html.slice(previous,match.index).match(/\n/g)||[]).length;previous=match.index;
  if(!match[1])continue;
  const tag=match[1].toLowerCase();const closing=match[0].startsWith('</');
  if(closing){
   if(voids.has(tag)){issue('Void element has a closing tag: '+tag);continue;}
   const top=stack.at(-1);
   if(!top||top.tag!==tag){issue('Unexpected </'+tag+'>; expected '+(top?'</'+top.tag+'>':'no closing tag'));const index=stack.map(n=>n.tag).lastIndexOf(tag);if(index>=0)stack.splice(index);}
   else stack.pop();
   continue;
  }
  const attrs=attributes(match[0]);const names=new Set();const values=Object.fromEntries(attrs.map(a=>[a.name,a.value]));
  for(const attr of attrs){if(names.has(attr.name))issue('Duplicate attribute: '+attr.name);names.add(attr.name);}
  if(values.id!==undefined){
   if(!values.id||/\s/.test(values.id))issue('Empty ID or whitespace in ID: '+JSON.stringify(values.id));
   if(ids.has(values.id))issue('Duplicate ID: '+values.id+' (first at line '+ids.get(values.id)+')');else ids.set(values.id,line);
  }
  if(tag==='label'&&values.for)refs.push({id:values.for,line,kind:'label'});
  for(const attr of ['aria-labelledby','aria-describedby','aria-controls'])if(values[attr])for(const id of values[attr].split(/\s+/))refs.push({id,line,kind:attr});
  if(tag==='a'&&/^#[^#]+/.test(values.href||''))refs.push({id:values.href.slice(1),line,kind:'anchor'});
  if(tag==='img'&&values.alt===undefined)issue('Image is missing alt text');
  const parent=stack.at(-1)?.tag;
  if(children[parent]&&!children[parent].has(tag))issue('Invalid child '+tag+' inside '+parent);
  if(phrasing.has(parent)&&blocks.has(tag))issue('Block element '+tag+' inside '+parent);
  if(tag==='li'&&!['ul','ol','menu'].includes(parent))issue('li must be inside a list');
  if(['td','th'].includes(tag)&&parent!=='tr')issue(tag+' must be inside tr');
  if(tag==='form'&&stack.some(n=>n.tag==='form'))issue('Nested forms are not allowed');
  if(tag==='a'&&stack.some(n=>n.tag==='a'))issue('Nested links are not allowed');
  counts.set(tag,(counts.get(tag)||0)+1);
  if(/\/\s*>$/.test(match[0])&&!voids.has(tag)&&!stack.some(n=>n.tag==='svg'))issue('Non-void HTML element is self-closing: '+tag);
  if(!voids.has(tag)&&!(/\/\s*>$/.test(match[0])&&stack.some(n=>n.tag==='svg'))){
   stack.push({tag,line});
   if(rawText.has(tag)){
    const closingExpression=new RegExp('</'+tag+'\\s*>','ig');closingExpression.lastIndex=tokens.lastIndex;const end=closingExpression.exec(html);
    if(end)tokens.lastIndex=end.index;else{issue('Missing </'+tag+'>');break;}
   }
  }
 }
 for(const node of stack)issue('Unclosed <'+node.tag+'>',node.line);
 if(!fragment){
  for(const tag of ['html','head','body','main'])if(counts.get(tag)!==1)issue('Expected exactly one '+tag,1);
  if(!ids.has('wrapper'))issue('Missing wrapper',1);
  if(!ids.has('main-content'))issue('Missing main-content target',1);
  if(expanded){
   for(const id of ['hd','ft'])if(!ids.has(id))issue('Missing shared '+id,1);
   if(ids.has('hd')&&ids.get('hd')>ids.get('main-content'))issue('Header must precede main content',1);
   if(ids.has('ft')&&ids.get('ft')<ids.get('main-content'))issue('Footer must follow main content',1);
  }
  for(const ref of refs)if(!ids.has(ref.id))issue('Missing '+ref.kind+' target: '+ref.id,ref.line);
 }
 return issues;
}
function expandedHTML(file,depth=0){
 if(depth>5)throw Error('Recursive include: '+file);
 return fs.readFileSync(path.join(root,file),'utf8').replace(/<([a-z][\w:-]*)\b[^>]*\bdata-include\s*=\s*(['"])(.*?)\2[^>]*>\s*<\/\1>/gi,(all,tag,q,url)=>{
  const target=local(url,file);if(!target)throw Error('Invalid local include: '+url);
  return expandedHTML(target,depth+1);
 });
}
module.exports={inspectStructure,expandedHTML};
