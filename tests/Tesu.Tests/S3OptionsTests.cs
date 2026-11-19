using Tesu.Infrastructure.Storage;
using Xunit;

namespace Tesu.Tests;

public class S3OptionsTests
{
    [Fact]
    public void Defaults_to_the_Mumbai_region_and_the_bucket_own_address()
    {
        var o = new S3Options { BucketName = "dihat-media" };
        Assert.Equal("ap-south-1", o.Region);
        Assert.Equal("https://dihat-media.s3.ap-south-1.amazonaws.com/blog/2026/11/a.jpg", o.PublicUrl("blog/2026/11/a.jpg"));
    }

    [Fact]
    public void A_public_base_url_replaces_the_bucket_address()
    {
        var o = new S3Options { BucketName = "dihat-media", PublicBaseUrl = " https://cdn.dihat.in/ " };
        Assert.Equal("https://cdn.dihat.in/blog/a.jpg", o.PublicUrl("blog/a.jpg"));
    }

    [Theory]
    [InlineData(null, false)]
    [InlineData("  ", false)]
    [InlineData("dihat-media", true)]
    public void Storage_counts_as_set_up_only_when_a_bucket_is_named(string? bucket, bool expected) =>
        Assert.Equal(expected, new S3Options { BucketName = bucket }.IsConfigured);

    [Fact]
    public void The_same_picture_always_gets_the_same_object_name()
    {
        byte[] a = [1, 2, 3], b = [1, 2, 4];
        var first = S3BlogImageStore.KeyFor("blog/", a, "image/jpeg");
        Assert.Equal(first, S3BlogImageStore.KeyFor("blog/", [1, 2, 3], "image/jpeg"));
        Assert.NotEqual(first, S3BlogImageStore.KeyFor("blog/", b, "image/jpeg"));
        Assert.Matches("^blog/[0-9a-f]{32}\\.jpg$", first);
        Assert.EndsWith(".png", S3BlogImageStore.KeyFor("blog/", a, "image/png"));
    }
}
