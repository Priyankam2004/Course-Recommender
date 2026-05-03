import os
import json
import requests
from datetime import datetime
from dotenv import load_dotenv
from typing import List, Dict, Any

# Load environment variables
load_dotenv()

GITHUB_TOKEN = os.getenv("GITHUB_TOKEN")
YOUTUBE_API_KEY = os.getenv("YOUTUBE_API_KEY")

TOPICS = [
    "Web Development",
    "React",
    "Machine Learning",
    "Backend Development",
    "Deep Learning",
    "Python",
    "System Design",
    "JavaScript",
    "DevOps",
    "AI Engineering",
    "TypeScript",
    "Computer Science",
    "Data Structures",
    "Rust",
    "NLP"
]

def fetch_github_resources() -> List[Dict[str, Any]]:
    """Fetch repositories from GitHub."""
    print("Fetching GitHub resources...")
    resources = []
    
    headers = {
        "Accept": "application/vnd.github.v3+json"
    }
    if GITHUB_TOKEN:
        headers["Authorization"] = f"token {GITHUB_TOKEN}"
    else:
        print("⚠️ No GITHUB_TOKEN found. Rate limits will be heavily restricted.")

    for topic in TOPICS:
        print(f"  Searching GitHub for topic: {topic}")
        # Build query for highly starred repos related to topics or tutorials
        query = f"topic:{topic.lower().replace(' ', '-')} stars:>1000"
        url = f"https://api.github.com/search/repositories?q={query}&sort=stars&order=desc&per_page=5"
        
        response = requests.get(url, headers=headers)
        if response.status_code == 200:
            data = response.json()
            for item in data.get("items", []):
                resources.append({
                    "title": item["name"],
                    "description": item["description"] or "",
                    "url": item["html_url"],
                    "source": "github",
                    "topic": topic,
                    "tags": item.get("topics", [])[:5], # Take top 5 tags
                    "difficulty": "intermediate", # Default
                    "author": item["owner"]["login"],
                    "stars": item["stargazers_count"],
                    "forks": item["forks_count"],
                    "watchers": item["watchers_count"],
                    "created_at": item["created_at"],
                    "qualityScore": 0.90 # Default high core for popular repos
                })
        else:
            print(f"  ❌ Error fetching GitHub data for {topic}: {response.status_code}")
            if response.status_code == 403:
                print("  👉 Rate limit likely exceeded. Set GITHUB_TOKEN.")
                break # Stop fetching github if rate limited

    return resources

def fetch_youtube_resources() -> List[Dict[str, Any]]:
    """Fetch videos from YouTube."""
    print("Fetching YouTube resources...")
    resources = []
    
    if not YOUTUBE_API_KEY:
        print("⚠️ No YOUTUBE_API_KEY found. Skipping YouTube fetch.")
        return resources

    for topic in TOPICS:
        print(f"  Searching YouTube for topic: {topic}")
        search_query = f"{topic} course tutorial"
        search_url = f"https://www.googleapis.com/youtube/v3/search?part=snippet&q={search_query}&type=video&maxResults=5&order=viewCount&key={YOUTUBE_API_KEY}"
        
        response = requests.get(search_url)
        if response.status_code == 200:
            data = response.json()
            video_ids = [item["id"]["videoId"] for item in data.get("items", [])]
            
            if not video_ids:
                continue

            # Fetch detailed stats for the videos
            video_ids_str = ",".join(video_ids)
            stats_url = f"https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&id={video_ids_str}&key={YOUTUBE_API_KEY}"
            
            stats_response = requests.get(stats_url)
            if stats_response.status_code == 200:
                stats_data = stats_response.json()
                for item in stats_data.get("items", []):
                    snippet = item["snippet"]
                    stats = item["statistics"]
                    
                    resources.append({
                        "title": snippet["title"],
                        "description": snippet["description"],
                        "url": f"https://www.youtube.com/watch?v={item['id']}",
                        "source": "youtube",
                        "topic": topic,
                        "tags": snippet.get("tags", [])[:5],
                        "difficulty": "beginner", # Default
                        "author": snippet["channelTitle"],
                        "views": int(stats.get("viewCount", 0)),
                        "likes": int(stats.get("likeCount", 0)),
                        "comments": int(stats.get("commentCount", 0)),
                        "publish_date": snippet["publishedAt"],
                        "qualityScore": 0.85
                    })
            else:
                 print(f"  ❌ Error fetching YouTube stats for {topic}: {stats_response.status_code}")
        else:
            print(f"  ❌ Error fetching YouTube search for {topic}: {response.status_code}")
            if response.status_code in [403, 401]:
               print("  👉 API Key invalid or quota exceeded.")
               break
               
    return resources

def main():
    print("🚀 Starting data ingestion...")
    
    # 1. Fetch GitHub Resources
    github_resources = fetch_github_resources()
    print(f"✅ Fetched {len(github_resources)} GitHub repositories.")
    
    # 2. Fetch YouTube Resources
    youtube_resources = fetch_youtube_resources()
    print(f"✅ Fetched {len(youtube_resources)} YouTube videos.")
    
    # 3. Combine and Save
    all_resources = github_resources + youtube_resources
    
    if not all_resources:
        print("❌ No resources fetched. Check API keys and limits.")
        return
        
    output_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "seed_resources.json")
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(all_resources, f, indent=2, ensure_ascii=False)
        
    print(f"🎉 Successfully saved {len(all_resources)} resources to {output_path}")

if __name__ == "__main__":
    main()
