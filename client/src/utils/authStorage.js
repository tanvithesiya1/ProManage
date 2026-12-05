// Tab-specific storage utility for auth tokens
export const getTabId = () => {
  let tabId = sessionStorage.getItem('tabId');
  if (!tabId) {
    tabId = 'tab_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    sessionStorage.setItem('tabId', tabId);
  }
  return tabId;
};

export const getTabToken = () => {
  const tabId = getTabId();
  return sessionStorage.getItem(`token_${tabId}`);
};

export const setTabToken = (token) => {
  const tabId = getTabId();
  sessionStorage.setItem(`token_${tabId}`, token);
};

export const removeTabToken = () => {
  const tabId = getTabId();
  sessionStorage.removeItem(`token_${tabId}`);
};
