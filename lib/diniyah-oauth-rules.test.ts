import {describe,it,expect} from "vitest";
import {createHash} from "node:crypto";
import {oauthRedirectAllowed,oauthScopes,oauthPkceMatches,oauthPkceChallenge,oauthResourceAllowed,OAUTH_RESOURCE} from "./diniyah-oauth-rules";
describe("Diniyah OAuth 2.1",()=>{
 it("only allows actual ChatGPT OAuth callbacks",()=>{
  expect(oauthRedirectAllowed("https://chatgpt.com/connector/oauth/0123456789")).toBe(true);
  for(const url of ["https://chatgpt.com.evil.test/connector/oauth/0123456789","https://evil.test/connector/oauth/0123456789","https://chatgpt.com/connector/oauth/0123456789?x=1","http://chatgpt.com/connector/oauth/0123456789","https://chatgpt.com/@evil.test"])expect(oauthRedirectAllowed(url)).toBe(false);
 });
 it("restricts requested scopes and audience",()=>{
  expect(oauthScopes("diniyah:read diniyah:write")).toBe("diniyah:read diniyah:write");
  expect(oauthScopes("diniyah:admin")).toBe(null);
  expect(oauthResourceAllowed(OAUTH_RESOURCE)).toBe(true);
  expect(oauthResourceAllowed("https://evil.test/mcp")).toBe(false);
 });
 it("validates PKCE S256 and blocks replayable / weak verifiers",()=>{
  const verifier="test-verifier-0123456789abcdefghijklmnopqrstuvwxyz";
  const challenge=createHash("sha256").update(verifier).digest("base64url");
  expect(oauthPkceChallenge(challenge)).toBe(true);
  expect(oauthPkceMatches(verifier,challenge)).toBe(true);
  expect(oauthPkceMatches(verifier+"x",challenge)).toBe(false);
  expect(oauthPkceMatches("weak",challenge)).toBe(false);
 });
});
