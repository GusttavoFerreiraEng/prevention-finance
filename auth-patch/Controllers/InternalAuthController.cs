// Copie este controller para o projeto ApiAutenticacao existente.
// Verifique o nome do esquema JwtBearer registrado no Program.cs ("Bearer" por padrão).
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ApiAutenticacao.Controllers;

[ApiController]
[Route("internal/auth")]
public class InternalAuthController : ControllerBase
{
    private readonly IConfiguration _configuration;
    public InternalAuthController(IConfiguration configuration) => _configuration = configuration;

    [Authorize(AuthenticationSchemes = "Bearer")]
    [HttpGet("validate")]
    public IActionResult Validate()
    {
        // Essa rota deve também ficar privada na rede (não apenas depender desta chave).
        var expected = _configuration["InternalAuth:ServiceKey"];
        var supplied = Request.Headers["X-Internal-Service-Key"].ToString();
        if (string.IsNullOrWhiteSpace(expected) ||
            string.IsNullOrWhiteSpace(supplied) ||
            !FixedTimeEquals(expected, supplied))
            return Unauthorized();

        // OnTokenValidated já deve ter conferido o SecurityStamp no banco.
        var subject = User.FindFirst("sub")?.Value ??
                      User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!long.TryParse(subject, out var id)) return Unauthorized();
        Response.Headers.CacheControl = "no-store";
        return Ok(new { active = true, sub = id.ToString() });
    }

    private static bool FixedTimeEquals(string a, string b)
    {
        var first = SHA256.HashData(Encoding.UTF8.GetBytes(a));
        var second = SHA256.HashData(Encoding.UTF8.GetBytes(b));
        return CryptographicOperations.FixedTimeEquals(first, second);
    }
}
