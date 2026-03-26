export default async function globalSetup(): Promise<void> {
  // Integration tests require PostgreSQL and mock BidSwitch
  // Start with: docker compose up -d postgres mock-bidswitch
  console.log('\n🔧 Integration test setup');
  console.log('Ensure PostgreSQL and mock BidSwitch are running:');
  console.log('  docker compose up -d postgres mock-bidswitch\n');
}
