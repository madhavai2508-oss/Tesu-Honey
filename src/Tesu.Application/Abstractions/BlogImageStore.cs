namespace Tesu.Application.Abstractions;

/// <summary>Where uploaded blog pictures are kept (an S3 bucket). Not the database: pictures are big and static.</summary>
public interface IBlogImageStore
{
    /// <summary>False until a bucket is named in the S3 settings. Uploads are refused with a clear message until then.</summary>
    bool IsConfigured { get; }

    /// <summary>Stores one picture under a new random name and returns the https address shoppers load it from.</summary>
    Task<string> SaveAsync(byte[] data, string contentType, CancellationToken ct = default);
}
