namespace Tesu.Infrastructure.Storage;

/// <summary>
/// The S3 bucket blog pictures go to. Settings section "S3" (environment: TESU_S3__BucketName and so on).
///
/// AccessKeyId and SecretAccessKey are optional: left empty, the AWS SDK looks for credentials the usual
/// way (an IAM role on the server, the AWS_* environment variables, ~/.aws/credentials). The secret key is
/// a secret: it belongs in the server's settings or environment, never in git.
///
/// The bucket must let the public read objects under KeyPrefix (a bucket policy allowing s3:GetObject on
/// "blog/*"), because shoppers' browsers load the pictures straight from it. The upload itself needs only
/// s3:PutObject on that same prefix.
/// </summary>
public sealed class S3Options
{
    public const string SectionName = "S3";

    public string? BucketName { get; set; }

    /// <summary>Mumbai.</summary>
    public string Region { get; set; } = "ap-south-1";

    public string? AccessKeyId { get; set; }
    public string? SecretAccessKey { get; set; }

    /// <summary>Folder inside the bucket. Everything this app uploads goes under it.</summary>
    public string KeyPrefix { get; set; } = "blog/";

    /// <summary>
    /// Where the pictures are served from, e.g. https://cdn.dihat.in when a CloudFront domain sits in front of the
    /// bucket. Empty = the bucket's own address.
    /// </summary>
    public string? PublicBaseUrl { get; set; }

    public bool IsConfigured => !string.IsNullOrWhiteSpace(BucketName);

    /// <summary>The https address of an object.</summary>
    public string PublicUrl(string key)
    {
        var baseUrl = string.IsNullOrWhiteSpace(PublicBaseUrl)
            ? $"https://{BucketName}.s3.{Region}.amazonaws.com"
            : PublicBaseUrl.Trim().TrimEnd('/');
        return $"{baseUrl}/{key}";
    }
}
