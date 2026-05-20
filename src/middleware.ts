/**
 * ANML HTTP Middleware
 *
 * Middleware chain for intercepting and modifying HTTP requests
 * and responses in the ANML client.
 */

/** Context passed through the middleware chain */
export interface MiddlewareContext {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string | FormData;
}

/** Result from middleware processing */
export interface MiddlewareResult {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string | FormData;
}

/** HTTP middleware interface */
export interface HttpMiddleware {
  /** Process a request before it is sent */
  onRequest?(context: MiddlewareContext): MiddlewareResult | Promise<MiddlewareResult>;
  /** Process a response after it is received */
  onResponse?(response: Response): Response | Promise<Response>;
}

/**
 * Middleware chain that processes requests through a series of middleware.
 */
export class MiddlewareChain {
  private middlewares: HttpMiddleware[] = [];

  /** Add a middleware to the chain */
  use(middleware: HttpMiddleware): this {
    this.middlewares.push(middleware);
    return this;
  }

  /** Remove a middleware from the chain */
  remove(middleware: HttpMiddleware): this {
    const index = this.middlewares.indexOf(middleware);
    if (index !== -1) {
      this.middlewares.splice(index, 1);
    }
    return this;
  }

  /** Clear all middleware */
  clear(): this {
    this.middlewares = [];
    return this;
  }

  /** Process a request through all middleware */
  async processRequest(context: MiddlewareContext): Promise<MiddlewareResult> {
    let result: MiddlewareResult = { ...context };

    for (const middleware of this.middlewares) {
      if (middleware.onRequest) {
        result = await middleware.onRequest(result);
      }
    }

    return result;
  }

  /** Process a response through all middleware (in reverse order) */
  async processResponse(response: Response): Promise<Response> {
    let result = response;

    // Process in reverse order for responses
    for (let i = this.middlewares.length - 1; i >= 0; i--) {
      const middleware = this.middlewares[i];
      if (middleware.onResponse) {
        result = await middleware.onResponse(result);
      }
    }

    return result;
  }

  /** Get the number of middleware in the chain */
  get length(): number {
    return this.middlewares.length;
  }
}
