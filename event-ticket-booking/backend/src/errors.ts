/** Error carrying an HTTP status so services can signal failures without knowing about Express. */
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
