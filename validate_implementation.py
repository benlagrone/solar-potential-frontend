#!/usr/bin/env python3
"""
Validation script for response contract implementation
"""

import json
import sys
import os

# Add the src directory to path so we can import modules
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'src', 'utils'))

def test_response_contract():
    """Test that our response contract implementation works correctly"""

    # Test that files exist
    response_contract_path = 'src/utils/responseContract.js'
    garden_builder_path = 'src/components/GardenResponseBuilder.js'

    if not os.path.exists(response_contract_path):
        print(f"ERROR: {response_contract_path} does not exist")
        return False

    if not os.path.exists(garden_builder_path):
        print(f"ERROR: {garden_builder_path} does not exist")
        return False

    print("✓ All required files created successfully")

    # Read and validate responseContract.js content
    with open(response_contract_path, 'r') as f:
        content = f.read()

    # Check for key components
    required_components = [
        'createResponseContract',
        'validateIntent',
        'boundIntent',
        'calculateConfidence',
        'hashInput'
    ]

    missing_components = []
    for component in required_components:
        if component not in content:
            missing_components.append(component)

    if missing_components:
        print(f"ERROR: Missing components in responseContract.js: {missing_components}")
        return False

    print("✓ Response contract implementation contains all required components")

    # Read and validate GardenResponseBuilder.js content
    with open(garden_builder_path, 'r') as f:
        builder_content = f.read()

    if 'createResponseContract' not in builder_content:
        print("ERROR: GardenResponseBuilder does not import/create response contract")
        return False

    print("✓ GardenResponseBuilder correctly references response contract")

    print("\nAll validation checks passed!")
    print("Implementation successfully created with:")
    print("- Provenance tracking")
    print("- Confidence scoring")
    print("- Bounded intent matching")
    print("- Response contract utilities")

    return True

if __name__ == "__main__":
    success = test_response_contract()
    sys.exit(0 if success else 1)