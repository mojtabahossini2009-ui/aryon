declare module "bcryptjs" {
  const bcrypt: {
    hash(password: string, rounds: number): Promise<string>;
    compare(password: string, passwordHash: string): Promise<boolean>;
  };

  export default bcrypt;
}
