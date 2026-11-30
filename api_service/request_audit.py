from fastapi import Request, Response

try:
    from api_service.account_review import database_connection
except ImportError:
    from account_review import database_connection


def write_request_audit_record(request: Request, response: Response) -> None:
    client = request.client
    if client is None:
        return
    route = request.scope.get("route")
    route_template = getattr(route, "path", "<unmatched>")
    user_agent = request.headers.get("user-agent", "")[:512]
    with database_connection() as conn:
        conn.execute(
            """INSERT INTO request_audit_logs
                   (client_ip, http_method, route_template, user_agent, http_status)
                 VALUES (%s, %s, %s, %s, %s)""",
            (client.host, request.method[:16], route_template[:512], user_agent, response.status_code),
        )
        conn.commit()
