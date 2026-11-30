import {OAUTH_ORIGIN,OAUTH_RESOURCE,OAUTH_SCOPES} from "@/lib/diniyah-oauth-rules";
export function GET(){return Response.json({resource:OAUTH_RESOURCE,authorization_servers:[OAUTH_ORIGIN],scopes_supported:OAUTH_SCOPES,resource_documentation:OAUTH_ORIGIN+"/pengaturan/ai"},{headers:{"Cache-Control":"public, max-age=120"}})}
