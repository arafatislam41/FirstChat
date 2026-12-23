chrome.action.onClicked.addListener(async tab=>{
 const target={tabId:tab.id};
 try{
  const url=new URL(tab.url);
  if(!/^https:\/\/(www\.)?(facebook\.com\/messages|messenger\.com)\/(e2ee\/)?t\/[^/]+\/?$/.test(url.origin+url.pathname)){
   await chrome.action.setBadgeText({...target,text:'Chat'});return;
  }
  await chrome.action.setBadgeText({...target,text:''});
  await chrome.scripting.executeScript({target,files:['first.js']});
 }catch{await chrome.action.setBadgeText({...target,text:'!'})}
});
