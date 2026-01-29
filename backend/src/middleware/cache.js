const cacheMiddleware = (duration = 300) => { // Default 5 minutes
  return async (req, res, next) => {
    // Skip caching for POST, PUT, DELETE requests
    if (req.method !== 'GET') {
      return next();
    }

    // Generate cache key from URL and query parameters
    const cacheKey = `cache:${req.originalUrl}`;

    try {
      const { cacheManager } = require('../server'); // Import here to avoid circular dependency
      const cachedData = await cacheManager.get(cacheKey);

      if (cachedData) {
        // Send cached response
        return res.status(200).json(cachedData);
      }

      // Override res.json to cache the response
      const originalJson = res.json;
      res.json = function(data) {
        // Cache the response data
        cacheManager.set(cacheKey, data, duration).catch(console.error);
        // Send the original response
        originalJson.call(this, data);
      };

      next();
    } catch (error) {
      console.error('Cache middleware error:', error);
      next(); // Continue without caching if there's an error
    }
  };
};

module.exports = { cacheMiddleware };