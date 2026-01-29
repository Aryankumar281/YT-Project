// Helper function to get the auth token from session
export const getAuthToken = async () => {
  // In a real implementation, this would get the token from NextAuth session
  // For now, we'll return a placeholder
  return localStorage.getItem('auth-token') || null;
};

// Function to set the auth token
export const setAuthToken = (token: string) => {
  localStorage.setItem('auth-token', token);
};

// Function to remove the auth token
export const removeAuthToken = () => {
  localStorage.removeItem('auth-token');
};