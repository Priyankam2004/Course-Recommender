import axios from 'axios'

export const api = axios.create({
  baseURL: '',
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('recmind_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('recmind_token')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

/**
 * Ensure a resource exists in MongoDB before interacting with it.
 * For live-fetched resources (from GitHub/YouTube APIs) that don't have _id,
 * this upserts them into MongoDB and returns the MongoDB _id.
 */
export const ensureResource = async (resource: any): Promise<string | null> => {
  try {
    const { data } = await api.post('/api/interactions/ensure-resource', { resource })
    return data.resourceId
  } catch (err) {
    console.warn('Failed to ensure resource:', err)
    return null
  }
}

/**
 * Track a user interaction with a resource.
 * If the resource doesn't have an _id, it will be upserted into MongoDB first.
 */
export const trackInteraction = async (resourceIdOrResource: string | any, type: string, value?: number) => {
  try {
    let resourceId: string | null = null

    if (typeof resourceIdOrResource === 'string') {
      resourceId = resourceIdOrResource
    } else if (resourceIdOrResource?._id) {
      resourceId = resourceIdOrResource._id
    } else if (resourceIdOrResource?.url) {
      // Resource doesn't have _id — ensure it exists in DB first
      resourceId = await ensureResource(resourceIdOrResource)
    }

    if (!resourceId) {
      console.warn('No valid resourceId for interaction tracking')
      return null
    }

    const { data } = await api.post('/api/interactions', { resourceId, type, value })
    return data
  } catch (err) {
    console.warn('Failed to track interaction:', err)
    return null
  }
}

/**
 * Un-track an interaction (unlike/unsave).
 * If the resource doesn't have an _id, it will be looked up by URL first.
 */
export const untrackInteraction = async (resourceIdOrResource: string | any, type: string) => {
  try {
    let resourceId: string | null = null

    if (typeof resourceIdOrResource === 'string') {
      resourceId = resourceIdOrResource
    } else if (resourceIdOrResource?._id) {
      resourceId = resourceIdOrResource._id
    } else if (resourceIdOrResource?.url) {
      resourceId = await ensureResource(resourceIdOrResource)
    }

    if (!resourceId) {
      console.warn('No valid resourceId for untrack')
      return null
    }

    const endpoint = type === 'like' ? 'unlike' : 'unsave'
    const { data } = await api.post(`/api/interactions/${endpoint}`, { resourceId })
    return data
  } catch (err) {
    console.warn('Failed to untrack interaction:', err)
    return null
  }
}
