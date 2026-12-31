const PROJECT_NODES = [
  { id: 'p1', url: 'https://feoalohcptktytoasbfl.supabase.co', key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' },
  { id: 'p2', url: 'https://djvhlpydpecytltwrmeg.supabase.co', key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' },
  { id: 'p3', url: 'https://bmnigjlxkcysinbyxmui.supabase.co', key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' }
];

let currentIndex = parseInt(localStorage.getItem('as_active_node') || '0');

export const getClient = () => {
  const active = PROJECT_NODES[currentIndex];
  return { url: active.url, key: active.key };
};

export const rotateNode = async () => {
  const oldNode = PROJECT_NODES[currentIndex].id;
  currentIndex = (currentIndex + 1) % 3;
  localStorage.setItem('as_active_node', currentIndex);
  const newNode = PROJECT_NODES[currentIndex].id;
  
  console.warn(`[Router] Switching node: ${oldNode} -> ${newNode}`);
  
  // Trigger Rolling Sync on switch
  fetch(`${PROJECT_NODES[1].url}/functions/v1/rolling-sync`, {
    method: 'POST',
    body: JSON.stringify({ fromProject: oldNode, toProject: newNode, fullInitial: false })
  }).catch(e => console.error('Sync failed', e));

  return getClient();
};