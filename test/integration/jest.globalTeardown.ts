export default async function globalTeardown(): Promise<void> {
  console.log('\n🧹 Integration test teardown complete\n');
}
