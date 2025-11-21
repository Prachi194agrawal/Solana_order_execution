describe('Basic test', () => {
  test('should pass basic test', () => {
    expect(1 + 1).toBe(2);
  });

  test('should work with async operations', async () => {
    const result = await Promise.resolve('test');
    expect(result).toBe('test');
  });
});
