/**
 * The payload shape that JwtStrategy.validate() attaches to request.user.
 * Defined as a class (not an interface) so that emitDecoratorMetadata has a
 * runtime type reference when this is used in decorated controller signatures.
 */
export class JwtUser {
  id: string;
  email: string;
}
