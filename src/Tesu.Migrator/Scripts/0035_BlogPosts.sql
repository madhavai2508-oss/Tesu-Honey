/*
    Blog: posts written in the admin portal and shown on /blog.

      Slug          the post's address (/blog/<slug>); unique, lower-case, fixed by the first save.
      Body          plain text. A blank line starts a new paragraph; "## " starts a heading;
                    ![alt](image-url) shows a picture; [text](url) is a link. Never stored as HTML.
      CoverImageUrl address of the card / top picture (an https link or a /path on the site).
      IsPublished   only published posts are visible to shoppers. PublishedAt is set on first publish.

    A new table only: nothing existing is touched.
*/

CREATE TABLE dbo.BlogPosts (
    BlogPostId    INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_BlogPosts PRIMARY KEY,
    Slug          NVARCHAR(120)  NOT NULL,
    Title         NVARCHAR(160)  NOT NULL,
    Excerpt       NVARCHAR(320)  NULL,
    Body          NVARCHAR(MAX)  NOT NULL,
    CoverImageUrl NVARCHAR(500)  NULL,
    IsPublished   BIT            NOT NULL CONSTRAINT DF_BlogPosts_IsPublished DEFAULT 0,
    PublishedAt   DATETIME2(0)   NULL,
    CreatedAt     DATETIME2(0)   NOT NULL CONSTRAINT DF_BlogPosts_CreatedAt DEFAULT SYSUTCDATETIME(),
    UpdatedAt     DATETIME2(0)   NOT NULL CONSTRAINT DF_BlogPosts_UpdatedAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_BlogPosts_Slug UNIQUE (Slug)
);
GO

CREATE INDEX IX_BlogPosts_Published ON dbo.BlogPosts (IsPublished, PublishedAt DESC);
GO
