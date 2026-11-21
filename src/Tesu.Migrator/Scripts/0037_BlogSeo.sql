/*
    Blog: search-engine fields, set per post in the admin portal.

      SeoTitle        the page <title> and the headline in Google results. Empty = the post's title.
      SeoDescription  the grey snippet in Google results (meta description). Empty = the subtitle (Excerpt).
      Keywords        comma-separated search words. Used by the blog's own search box and the page's
                      keywords tag; Google itself ignores the tag, so it is a helper, not a ranking lever.
      CoverImageAlt   what the cover picture shows: read aloud by screen readers and used by image search.
      NoIndex         1 = ask search engines not to list this post (the post still opens from its link,
                      and is left out of sitemap.xml). Default 0 = listed.

    All nullable or defaulted: existing posts keep working unchanged.
    To undo:  ALTER TABLE dbo.BlogPosts DROP CONSTRAINT DF_BlogPosts_NoIndex;
              ALTER TABLE dbo.BlogPosts DROP COLUMN SeoTitle, SeoDescription, Keywords, CoverImageAlt, NoIndex;
*/

ALTER TABLE dbo.BlogPosts ADD
    SeoTitle       NVARCHAR(160) NULL,
    SeoDescription NVARCHAR(320) NULL,
    Keywords       NVARCHAR(300) NULL,
    CoverImageAlt  NVARCHAR(200) NULL,
    NoIndex        BIT           NOT NULL CONSTRAINT DF_BlogPosts_NoIndex DEFAULT 0;
GO
