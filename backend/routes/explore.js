const express = require('express');
const axios = require('axios');
const router = express.Router();

const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;

// Live search GitHub + YouTube for a topic
router.get('/', async (req, res) => {
  try {
    const { topic } = req.query;
    if (!topic) return res.status(400).json({ error: 'topic query param is required' });

    const [githubResults, youtubeResults] = await Promise.all([
      fetchGitHub(topic),
      fetchYouTube(topic),
    ]);

    res.json({ resources: [...githubResults, ...youtubeResults], topic });
  } catch (err) {
    console.error('Explore error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

async function fetchGitHub(topic) {
  const resources = [];
  const headers = { Accept: 'application/vnd.github.v3+json' };
  if (GITHUB_TOKEN) headers.Authorization = `token ${GITHUB_TOKEN}`;

  try {
    const query = `${topic} stars:>500`;
    const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&sort=stars&order=desc&per_page=8`;
    const { data } = await axios.get(url, { headers, timeout: 8000 });

    for (const item of (data.items || [])) {
      resources.push({
        title: item.name,
        description: item.description || '',
        url: item.html_url,
        source: 'github',
        topic,
        tags: (item.topics || []).slice(0, 5),
        difficulty: 'intermediate',
        author: item.owner?.login || '',
        stars: item.stargazers_count,
        forks: item.forks_count,
        popularity: Math.min(100, Math.round(Math.log(item.stargazers_count + 1) * 10)),
        qualityScore: 0.9,
        likes: 0, saves: 0, views: 0,
      });
    }
  } catch (err) {
    console.error('GitHub fetch error:', err.message);
  }
  return resources;
}

async function fetchYouTube(topic) {
  const resources = [];
  if (!YOUTUBE_API_KEY) return resources;

  try {
    const searchQuery = `${topic} course tutorial`;
    const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(searchQuery)}&type=video&maxResults=8&order=viewCount&key=${YOUTUBE_API_KEY}`;
    const { data } = await axios.get(searchUrl, { timeout: 8000 });
    const videoIds = (data.items || []).map(i => i.id.videoId).filter(Boolean);

    if (videoIds.length === 0) return resources;

    const statsUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${videoIds.join(',')}&key=${YOUTUBE_API_KEY}`;
    const statsRes = await axios.get(statsUrl, { timeout: 8000 });

    for (const item of (statsRes.data.items || [])) {
      const snippet = item.snippet;
      const stats = item.statistics;
      const views = parseInt(stats.viewCount || '0', 10);
      resources.push({
        title: snippet.title,
        description: snippet.description?.substring(0, 200) || '',
        url: `https://www.youtube.com/watch?v=${item.id}`,
        source: 'youtube',
        topic,
        tags: (snippet.tags || []).slice(0, 5),
        difficulty: 'beginner',
        author: snippet.channelTitle,
        views,
        likes: parseInt(stats.likeCount || '0', 10),
        popularity: Math.min(100, Math.round(Math.log(views + 1) * 5)),
        qualityScore: 0.85,
        saves: 0, stars: 0,
      });
    }
  } catch (err) {
    console.error('YouTube fetch error:', err.message);
  }
  return resources;
}

module.exports = router;
