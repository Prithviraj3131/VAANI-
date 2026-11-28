import requests
from bs4 import BeautifulSoup
from typing import List, Dict, Any
from app.core.config import settings


class WebSearchService:
    @staticmethod
    def search_web(query: str, max_results: int = 3) -> List[Dict[str, str]]:
        """
        Searches the internet for live information:
        1. Google Custom Search API (if GOOGLE_SEARCH_API_KEY + GOOGLE_SEARCH_CX are set)
        2. Serper.dev Google Search API (if SERPER_API_KEY is set)
        3. Keyless DuckDuckGo HTML Search + Wikipedia fallback (works immediately with zero keys)
        """
        results: List[Dict[str, str]] = []

        # 1. Google Custom Search JSON API
        if settings.GOOGLE_SEARCH_API_KEY and settings.GOOGLE_SEARCH_CX:
            try:
                resp = requests.get(
                    "https://www.googleapis.com/customsearch/v1",
                    params={
                        "key": settings.GOOGLE_SEARCH_API_KEY,
                        "cx": settings.GOOGLE_SEARCH_CX,
                        "q": query,
                        "num": max_results,
                    },
                    timeout=4,
                )
                if resp.status_code == 200:
                    for item in resp.json().get("items", [])[:max_results]:
                        results.append({
                            "title": item.get("title", ""),
                            "snippet": item.get("snippet", ""),
                            "url": item.get("link", ""),
                            "engine": "Google Custom Search",
                        })
                    if results:
                        return results
            except Exception:
                pass

        # 2. SerpApi (64-char key) or Serper.dev Google Search API
        if settings.SERPER_API_KEY:
            # Try SerpApi if key is 64 chars (standard SerpApi format) or if Serper returns non-200
            if len(settings.SERPER_API_KEY.strip()) >= 60:
                try:
                    resp = requests.get(
                        "https://serpapi.com/search.json",
                        params={"engine": "google", "q": query, "gl": "in", "num": max_results, "api_key": settings.SERPER_API_KEY},
                        timeout=5,
                    )
                    if resp.status_code == 200:
                        for item in resp.json().get("organic_results", [])[:max_results]:
                            results.append({
                                "title": item.get("title", ""),
                                "snippet": item.get("snippet", ""),
                                "url": item.get("link", ""),
                                "engine": "Google (SerpApi)",
                            })
                        if results:
                            return results
                except Exception:
                    pass
            try:
                resp = requests.post(
                    "https://google.serper.dev/search",
                    headers={"X-API-KEY": settings.SERPER_API_KEY, "Content-Type": "application/json"},
                    json={"q": query, "gl": "in", "num": max_results},
                    timeout=4,
                )
                if resp.status_code == 200:
                    for item in resp.json().get("organic", [])[:max_results]:
                        results.append({
                            "title": item.get("title", ""),
                            "snippet": item.get("snippet", ""),
                            "url": item.get("link", ""),
                            "engine": "Google (Serper)",
                        })
                    if results:
                        return results
            except Exception:
                pass

        # 3. Keyless DuckDuckGo Web Search (works out-of-the-box)
        try:
            resp = requests.post(
                "https://html.duckduckgo.com/html/",
                data={"q": query},
                headers={
                    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
                },
                timeout=4,
            )
            if resp.status_code == 200:
                soup = BeautifulSoup(resp.text, "html.parser")
                for res_div in soup.select(".result")[:max_results]:
                    title_el = res_div.select_one(".result__a")
                    snip_el = res_div.select_one(".result__snippet")
                    if title_el and snip_el:
                        results.append({
                            "title": title_el.get_text(strip=True),
                            "snippet": snip_el.get_text(strip=True),
                            "url": title_el.get("href", ""),
                            "engine": "Live Web Search",
                        })
                if results:
                    return results
        except Exception:
            pass

        # 4. Google News RSS Search (fast, reliable, works for Indian market/weather/news queries)
        try:
            rss_resp = requests.get(
                "https://news.google.com/rss/search",
                params={"q": query, "hl": "en-IN", "gl": "IN", "ceid": "IN:en"},
                headers={"User-Agent": "Mozilla/5.0"},
                timeout=4,
            )
            if rss_resp.status_code == 200:
                soup = BeautifulSoup(rss_resp.text, "xml")
                for item in soup.find_all("item")[:max_results]:
                    title = item.title.get_text(strip=True) if item.title else ""
                    pub = item.pubDate.get_text(strip=True) if item.pubDate else ""
                    link = item.link.get_text(strip=True) if item.link else ""
                    if title:
                        results.append({
                            "title": title,
                            "snippet": f"{title} ({pub[:16]})",
                            "url": link,
                            "engine": "Google News Search",
                        })
                if results:
                    return results
        except Exception:
            pass

        # 5. Wikipedia API fallback
        try:
            resp = requests.get(
                "https://en.wikipedia.org/w/api.php",
                params={"action": "query", "list": "search", "srsearch": query, "format": "json", "srlimit": max_results},
                headers={"User-Agent": "VAANI-Krishi-AI/1.0"},
                timeout=3,
            )
            if resp.status_code == 200:
                for item in resp.json().get("query", {}).get("search", []):
                    clean_snip = BeautifulSoup(item.get("snippet", ""), "html.parser").get_text()
                    results.append({
                        "title": item.get("title", ""),
                        "snippet": clean_snip,
                        "url": f"https://en.wikipedia.org/wiki/{requests.utils.quote(item.get('title', ''))}",
                        "engine": "Wikipedia",
                    })
        except Exception:
            pass

        return results
