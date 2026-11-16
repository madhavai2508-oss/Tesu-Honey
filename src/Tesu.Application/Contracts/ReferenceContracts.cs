namespace Tesu.Application.Contracts;

/// <summary>One entry in the state dropdown. Code is the GST state code.</summary>
public sealed record StateOption(string Code, string Name);

public sealed record PincodeInfo(
    string Pincode,
    string? City,
    string StateCode,
    string? StateName,
    bool IsCodAvailable,
    byte? EstimatedDays,
    bool IsActive);
