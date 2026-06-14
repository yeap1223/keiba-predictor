export interface Product {
  rank: number;
  title: string;
  url: string;
  imageUrl: string;
  price: string;
  genre: string;
  genreLabel: string;
  postText: string;
  hashtags: string[];
}

export interface ScrapingResult {
  success: boolean;
  products: Product[];
  error?: string;
}

export interface ExportItem {
  title: string;
  url: string;
  postText: string;
  hashtags: string[];
}

export interface GenreConfig {
  id: string;
  label: string;
  url: string;
  hashtagSeeds: string[];
}

export interface RegenerateRequest {
  title: string;
  genre: string;
  genreLabel: string;
}
