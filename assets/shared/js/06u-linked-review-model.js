'use strict';

(function linkedReviewModel(root){
  const clone=value=>value===undefined?undefined:structuredClone(value);
  function canonical(value){
    if(value===undefined)return 'undefined';
    if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
    if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+canonical(value[key])).join(',')+'}';
    return JSON.stringify(value);
  }
  const equal=(a,b)=>canonical(a)===canonical(b);
  const object=value=>value&&typeof value==='object'&&!Array.isArray(value);
  function edit(base,value){
    let start=0,end=0;
    while(start<base.length&&start<value.length&&base[start]===value[start])start++;
    while(end<base.length-start&&end<value.length-start&&base[base.length-end-1]===value[value.length-end-1])end++;
    return {start,end:base.length-end,lines:value.slice(start,value.length-end)};
  }
  function mergeText(base,local,cloud){
    const lines=base.split('\n'),a=edit(lines,local.split('\n')),b=edit(lines,cloud.split('\n'));
    if(a.start===b.start||!(a.end<=b.start||b.end<=a.start))return {ok:false};
    const result=[...lines];
    for(const patch of [a,b].sort((x,y)=>y.start-x.start))result.splice(patch.start,patch.end-patch.start,...patch.lines);
    return {ok:true,value:result.join('\n')};
  }
  // Only provably independent edits merge. Arrays and overlapping text stay explicit.
  function merge(base,local,cloud){
    if(equal(local,cloud))return {ok:true,value:clone(local)};
    if(equal(base,local))return {ok:true,value:clone(cloud)};
    if(equal(base,cloud))return {ok:true,value:clone(local)};
    if(typeof base==='string'&&typeof local==='string'&&typeof cloud==='string'&&base.includes('\n'))return mergeText(base,local,cloud);
    if(object(base)&&object(local)&&object(cloud)){
      const result={};
      for(const key of new Set([...Object.keys(base),...Object.keys(local),...Object.keys(cloud)])){
        const item=merge(base[key],local[key],cloud[key]);if(!item.ok)return {ok:false};
        if(item.value!==undefined)result[key]=item.value;
      }
      return {ok:true,value:result};
    }
    return {ok:false};
  }
  const labels={documents:'Storyline & Documents',naming:'Naming & Facts',settings:'Settings & Word Editing'};
  function plan(local,cloud,baseline){
    const rows=[];
    for(const key of new Set([...Object.keys(local),...Object.keys(cloud),...Object.keys(baseline?.local||{}),...Object.keys(baseline?.cloud||{})])){
      const l=local[key],c=cloud[key],bl=baseline?.local?.[key],bc=baseline?.cloud?.[key];
      if(!l&&!c&&!bl&&!bc)continue;
      let localChanged=baseline?!equal(l?.value,bl?.value):!equal(l?.value,c?.value);
      let cloudChanged=baseline?!equal(c?.value,bc?.value):!equal(l?.value,c?.value);
      if(!localChanged&&!cloudChanged)continue;
      let combined;
      if(equal(l?.value,c?.value))combined={ok:true,value:clone(l?.value)};
      else if(localChanged&&!cloudChanged)combined={ok:true,value:clone(l?.value)};
      else if(cloudChanged&&!localChanged)combined={ok:true,value:clone(c?.value)};
      else if(baseline&&equal(bl?.value,bc?.value))combined=merge(bl?.value,l?.value,c?.value);
      else combined={ok:false};
      const info=l||c||bl||bc;
      rows.push({key,category:info.category,title:info.title,type:info.type,local:l,cloud:c,base:bl||bc,
        localChanged,cloudChanged,history:baseline?.version===1,conflict:!combined.ok,merged:combined.value,
        action:!l?'Removed locally':!c?'Removed in cloud':!bl&&!bc&&baseline?.version===1?'Added':'Updated'});
    }
    return {rows,cloudChanged:rows.some(row=>row.cloudChanged&&!equal(row.local?.value,row.cloud?.value)),conflicts:rows.filter(row=>row.conflict).length};
  }
  function resolve(local,cloud,review,choices){
    const target=clone(cloud);
    for(const row of review.rows){
      const choice=choices[row.key]||'merge';
      let value;
      if(choice==='local')value=row.local?.value;
      else if(choice==='cloud')value=row.cloud?.value;
      else if(choice==='delete'){
        if(row.type==='project')throw new Error('Project information cannot be deleted. Choose Local or Cloud.');
        value=undefined;
      }else{
        if(row.conflict)throw new Error('Choose a version for every conflict.');
        value=row.merged;
      }
      if(value===undefined)delete target[row.key];
      else target[row.key]={...(row.local||row.cloud||row.base),value:clone(value)};
    }
    return target;
  }
  function flatten(value,path=[],result=[]){
    if(object(value)&&Object.keys(value).length){for(const key of Object.keys(value))flatten(value[key],[...path,key],result);}
    else result.push({path,value});
    return result;
  }
  function setPath(target,path,value){
    let node=target;
    for(const key of path.slice(0,-1)){
      if(['__proto__','constructor','prototype'].includes(key))throw new Error('Invalid settings path.');
      if(!object(node[key]))node[key]={};node=node[key];
    }
    const last=path.at(-1);if(['__proto__','constructor','prototype'].includes(last))throw new Error('Invalid settings path.');
    node[last]=clone(value);return target;
  }
  root.LmLinkedReviewModel=Object.freeze({canonical,equal,merge,plan,resolve,flatten,setPath,labels});
})(typeof window==='undefined'?globalThis:window);
