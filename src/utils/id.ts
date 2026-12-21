// Creates a random unique id such as "3b241101-e2bb-4255-8caf-4136c566a962".
// crypto.randomUUID() is built into modern browsers (on localhost and https pages).
export function createId(): string {
  return crypto.randomUUID()
}
