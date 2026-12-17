-- News now comes from official sites (NTA, National Scholarship Portal) instead of Gemini with
-- Google Search. Gemini only adds a short English and Hindi summary to each real item.
-- Items fetched the old way have no official source behind them, so they are dropped.
DELETE FROM news_items;
DELETE FROM news_fetches;
ALTER TABLE news_items ADD COLUMN summary_hi TEXT;
ALTER TABLE news_fetches DROP COLUMN search_entry_point;
