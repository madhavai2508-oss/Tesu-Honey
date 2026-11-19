using Amazon;
using Amazon.Runtime;
using Amazon.S3;
using Amazon.S3.Model;
using Microsoft.Extensions.Options;
using Tesu.Application.Abstractions;

namespace Tesu.Infrastructure.Storage;

/// <summary>Puts blog pictures in the S3 bucket named in <see cref="S3Options"/>.</summary>
public sealed class S3BlogImageStore(IOptions<S3Options> options) : IBlogImageStore, IDisposable
{
    private readonly S3Options _o = options.Value;

    // Built on first upload, so an API with no S3 settings starts (and runs everything else) normally.
    private readonly Lazy<AmazonS3Client> _client = new(() =>
    {
        var o = options.Value;
        var region = RegionEndpoint.GetBySystemName(o.Region);
        return string.IsNullOrWhiteSpace(o.AccessKeyId)
            ? new AmazonS3Client(region)
            : new AmazonS3Client(new BasicAWSCredentials(o.AccessKeyId, o.SecretAccessKey), region);
    });

    public bool IsConfigured => _o.IsConfigured;

    public async Task<string> SaveAsync(byte[] data, string contentType, CancellationToken ct = default)
    {
        var key = KeyFor(_o.KeyPrefix, data, contentType);

        using var body = new MemoryStream(data);
        var put = new PutObjectRequest { BucketName = _o.BucketName, Key = key, InputStream = body, ContentType = contentType };
        put.Headers.CacheControl = "public, max-age=31536000, immutable"; // the name never gets new bytes
        await _client.Value.PutObjectAsync(put, ct);

        return _o.PublicUrl(key);
    }

    /// <summary>
    /// The object name is made from the picture's own bytes (SHA-256, first 128 bits), so uploading the same picture
    /// twice gives the same address: a post can tell its cover and a body picture are one photo and show it once,
    /// and the bucket holds it once. Different pictures cannot clash, and the name is still unguessable.
    /// </summary>
    public static string KeyFor(string keyPrefix, byte[] data, string contentType)
    {
        var ext = contentType switch { "image/png" => ".png", "image/webp" => ".webp", "image/gif" => ".gif", _ => ".jpg" };
        return $"{keyPrefix}{Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(data))[..32].ToLowerInvariant()}{ext}";
    }

    public void Dispose()
    {
        if (_client.IsValueCreated) _client.Value.Dispose();
    }
}
