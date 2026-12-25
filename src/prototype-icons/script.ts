/** PROTOTYPE, throwaway. Sets the icon style before the first paint. */
export const ICON_SCRIPT = `(()=>{let v=new URLSearchParams(location.search).get('icons');try{v=v||sessionStorage.icons;if(v)sessionStorage.icons=v}catch{}document.documentElement.dataset.icons=v||'xbox'})()`;
